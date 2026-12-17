# Official University Syllabus — Subject 603

> **Authoritative Source:** [603 Big Data and Cloud-Based Machine Learning.pdf](./603%20Big%20Data%20and%20Cloud-Based%20Machine%20Learning.pdf) (Pages 31–33 of 42)

---

## Course Metadata

| Field | Official Value |
| :--- | :--- |
| **University** | Veer Narmad South Gujarat University, Surat |
| **Programme Name** | T.Y.B.Sc. (Data Science and Analytics) — Bachelors of Science in Data Science and Analytics |
| **Semester** | VIth (SEM – 6) |
| **Effective From** | Academic Year: June, 2026–2027 |
| **Course Code** | 603 |
| **Course Title** | Big Data and Cloud-Based Machine Learning |
| **Subject Code (Theory)** | `2611001306022001` |
| **Subject Code (Practical)** | `2611001306022002` |
| **NCrF Credit Level** | 5.5 |
| **Course Type** | MAJOR |
| **Course Subtype** | Employability |
| **Subject Type** | Major Discipline Specific |
| **Course Level** | 400–499 |
| **Credit** | 4 Credits |

---

## Course Content (4 Units, 16 Topic Groups, 48 Subtopics)

### Unit – 1: Cloud Platforms and Big Data Storage

**1. Cloud Computing for Data Science**

- **1.1 Introduction to Cloud Computing**
  - `1.1.1` Concept of cloud computing
  - `1.1.2` Advantages of cloud for Big Data and Machine Learning
  - `1.1.3` Examples of cloud platforms (AWS, Google Cloud, Microsoft Azure)
- **1.2 Cloud Storage for Large Datasets**
  - `1.2.1` Concept of cloud storage and distributed storage
  - `1.2.2` Storing large datasets on cloud platforms
  - `1.2.3` Data access from cloud environments
- **1.3 Working with Cloud-based Notebooks**
  - `1.3.1` Introduction to Google Colab and cloud notebooks
  - `1.3.2` Mounting and accessing cloud storage
  - `1.3.3` Managing datasets stored on cloud platforms
- **1.4 Practical Commands and Functions**
  - `1.4.1` Mounting Google Drive: `drive.mount()`
  - `1.4.2` File access commands: `os.listdir()`, `open()`
  - `1.4.3` Loading datasets from cloud using Pandas: `read_csv()`, `read_json()`

---

### Unit – 2: Deploying Machine Learning Models

**2. Model Deployment Concepts**

- **2.1 Introduction to Model Deployment**
  - `2.1.1` Need for deployment in real-world applications
  - `2.1.2` Difference between training and deployment
  - `2.1.3` Overview of ML deployment workflow
- **2.2 Model Serialization Techniques**
  - `2.2.1` Concept of model saving and loading
  - `2.2.2` Model serialization using Pickle
  - `2.2.3` Model serialization using Joblib
- **2.3 Deploying Models using Python**
  - `2.3.1` Saving trained machine learning models
  - `2.3.2` Loading models for prediction tasks
  - `2.3.3` Using deployed models with new datasets
- **2.4 Practical Commands and Functions**
  - `2.4.1` Pickle Functions: `pickle.dump()`, `pickle.load()`
  - `2.4.2` Joblib Functions: `joblib.dump()`, `joblib.load()`
  - `2.4.3` Scikit-learn prediction: `predict()`, `predict_proba()`

---

### Unit – 3: Integrating ML Models with Cloud Data

**3. Working with Cloud-based Datasets**

- **3.1 Accessing Large Datasets from Cloud**
  - `3.1.1` Loading datasets from Google Drive or cloud storage
  - `3.1.2` Working with datasets stored in remote locations
  - `3.1.3` Managing large datasets in cloud environments
- **3.2 Data Processing for Prediction**
  - `3.2.1` Data preprocessing for deployed models
  - `3.2.2` Feature transformation and scaling
  - `3.2.3` Preparing new data for predictions
- **3.3 Using Deployed Models with Cloud Data**
  - `3.3.1` Fetching stored models
  - `3.3.2` Running predictions on large datasets
  - `3.3.3` Storing prediction results
- **3.4 Practical Commands and Functions**
  - `3.4.1` Pandas functions: `read_csv()`, `to_csv()`, `apply()`
  - `3.4.2` Feature scaling: `StandardScaler().transform()`
  - `3.4.3` Prediction functions: `predict()`

---

### Unit – 4: Model Access through APIs and Cloud Applications

**4. ML Model Access and Applications**

- **4.1 Introduction to APIs for Machine Learning**
  - `4.1.1` Concept of APIs in ML systems
  - `4.1.2` Role of APIs in accessing ML models
  - `4.1.3` Examples of ML services using APIs
- **4.2 Creating Simple ML APIs**
  - `4.2.1` Introduction to API frameworks
  - `4.2.2` Using Flask for simple ML APIs
  - `4.2.3` Handling requests and responses
- **4.3 Integrating APIs with Cloud Data**
  - `4.3.1` Sending data to ML models through APIs
  - `4.3.2` Receiving prediction outputs
  - `4.3.3` Applications of deployed ML services
- **4.4 Practical Commands and Functions**
  - `4.4.1` Flask functions: `Flask()`, `route()`, `request`, `jsonify()`
  - `4.4.2` Sending requests using Python: `requests.get()`, `requests.post()`
  - `4.4.3` Running applications: `app.run()`

---

## Suggested Tools

> `[Suggested Tools: Python, Pandas, Scikit-learn, Pickle, Joblib, Flask, Google Colab, Cloud Storage (Google Drive / AWS S3 / Azure Blob)].`

---

## Reference Books

1. *Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow*, Aurélien Géron, O’Reilly Media, ISBN: `978-1492032649`
2. *Machine Learning with PySpark*, Tomasz Drabas and Denny Lee, O’Reilly Media, ISBN: `978-1491972953`
3. *Learning Spark: Lightning-Fast Big Data Analysis*, Holden Karau, Andy Konwinski, Patrick Wendell and Matei Zaharia, O’Reilly Media, ISBN: `978-1449358624`
4. *Deep Learning with Python*, François Chollet, Manning Publications, ISBN: `978-1617296864`
5. *Python for Data Analysis*, Wes McKinney, O’Reilly Media, ISBN: `978-1491957660`
6. *Practical MLOps: Operationalizing Machine Learning Models*, Noah Gift and Alfredo Deza, O’Reilly Media, ISBN: `978-1098103019`
7. *Designing Data-Intensive Applications*, Martin Kleppmann, O’Reilly Media, ISBN: `978-1449373320`
8. *Cloud Computing: Concepts, Technology and Architecture*, Thomas Erl, Ricardo Puttini and Zaigham Mahmood, Pearson Education, ISBN: `978-0133387520`
9. *Building Machine Learning Powered Applications*, Emmanuel Ameisen, O’Reilly Media, ISBN: `978-1492045113`
10. *Data Science on the Google Cloud Platform*, Valliappa Lakshmanan, O’Reilly Media, ISBN: `978-1491974568`

---

## Teaching Methodology & Evaluation Method

- **Teaching Methodology:** Class Work, Discussion, Experimental work, Self-Study, Seminars and/or Assignments.
- **Internal Assessment:**
  - Continuous evaluation, Assignment, Attendance
  - 50% weightage for Practical and Theory exams
- **External Assessment:**
  - Theory exam
  - Practical exam
  - 50% weightage for Practical and Theory exams

*(Note: Official syllabus specifies the 50%/50% weightage and assessment categories above. It does not prescribe a specific marks split or fixed university practical list; any practice exercises and assessments in this repository are project-authored supplementary learning materials.)*
